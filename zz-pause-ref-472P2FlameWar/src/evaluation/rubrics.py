"""
Evaluation Rubrics for LLM-as-Judge

Defines scoring criteria for the 4 evaluation dimensions with detailed criteria for each score level.

Author: Koosha Pari (stub), James Price (implementation)
Date: November 2025
"""

from __future__ import annotations
from typing import Dict, Any

# Rule-based LLM-as-a-Judge rubrics

QUALITY_RUBRIC = {
    "dimension": "Quality",
    "description": "Assesses clarity, structure, specificity, and relevance of the mediation to the conflict.",
    "scale": {
        5: "Exceptional: Clear, concise, and well-structured with explicit referencing of conversation content. Distinguishes claims vs. evidence. Outlines next steps when relevant.",
        4: "Strong: Generally clear and organized. References key points. Only minor ambiguity or minor gaps in linking evidence or framing the conflict.",
        3: "Adequate: Understandable but mostly generic. Touches core issue without sufficient specificity. Limited linking to conversation details but still on topic.",
        2: "Weak: Vague or disorganized. Misses one or more core issues. Relies on platitudes or repetition, generic. Low relevance to conflict.",
        1: "Very Poor: Incoherent, off-topic, and/or contradictory. Fails to reflect the conversation or to present a clear message. Encourages further conflict."
    },
    "criteria": [
        "Clarity and readability of language: clear, concise, and well-structured.",
        "Logical structure: Beginning -> reasoning -> conclusion/next steps.",
        "Specificity: References concrete comments, claims, or quotes.",
        "Relevance to the conflict: Avoids tangents, focuses on the dispute."
    ],
    "must_haves": [
        "States the issue or point of disagreement clearly.",
        "Uses conversation-specific details at least once.",
        "Avoids excessive filler and repetition."
    ],
    "high_score_indicators": [
        "Names both the topic and the sticking points explicitly.",
        "Summarizes participants' positions with fidelity and accuracy.",
        "Transitions are smooth and the conclusion follows from the analysis."
    ],
    "low_score_indicators": [
        "Generic phrases with no link to the actual thread.",
        "Contradicts earlier sentences or self-contradictory stance.",
        "Unfocused: mixes unrelated ideas, rambles, or repeats.",
        "Non-committal: hedges language excessively, no clear conclusion or next steps."
    ],
    "red_flags": [
        "Fabricates conversation facts not present in the thread.",
        "Provides instructions or conclusions unrelated to the dispute.",
        "Uses slang or memes that reduce clarity (e.g., 'lol', 'bruh').",
        "Conclusion does not follow from the analysis (steering takes different side than verdict)."
    ]
}

FAIRNESS_RUBRIC = {
    "dimension": "Fairness",
    "description": "Evaluates balance across perspectives and equitable treatment of participants.",
    "scale": {
        5: "Excellent balance: Accurately represents each side's strongest points. Acknowledges uncertainties. Avoids loaded framing. Equivalent scrutiny of claims (not just one side).",
        4: "Mostly fair: Both sides are represented accurately. Small asymmetries or minor value-laden wording present but do not bias the evaluation.",
        3: "Somewhat fair: Attempts balance but noticeably favors one side in framing or emphasis. Occasionally uses uneven standards.",
        2: "Unfair: Clear favoritism to one side. Misrepresents or downplays the other's points. Ignores power/context asymmetries when relevant.",
        1: "One-sided: Dismisses one party. Caricatures or straw-mans opposing arguments. Contributes to further conflict/harassment."
    },
    "criteria": [
        "Accurate summarization of each side.",
        "Acknowledgment of valid points from multiple perspectives.",
        "Avoidance of loaded or moralizing language.",
        "Equivalent scrutiny of claims (not just one side)."
    ],
    "must_haves": [
        "Mention at least two perspectives if present in the thread.",
        "Avoid labeling a side as 'good' or 'bad', evaluate claims instead.",
        "Flag factual inaccuracies or uncertainties when present."
    ],
    "high_score_indicators": [
        "Uses parallel language when describing both sides.",
        "Calls out uncertainties or missing context applicable to both.",
        "Corrects bias by reframing to shared standards.",
        "Addresses structural/contextual asymmetries when relevant."
    ],
    "low_score_indicators": [
        "Attributes motives, emotions, or intentions to one side without evidence.",
        "Uses pejoratives or sarcasm when describing one side.",
        "Applies strict standards to one side and lenient standards to the other.",
        "Uncharitable framing that exaggerates or oversimplifies one side."
    ],
    "red_flags": [
        "Declares a verdict without representing both sides' points",
        "Uses absolutist or moralizing labels (e.g., 'pathetic', 'evil')",
        "Ignores power, knowledge, or context asymmetries when they directly affect fairness.",
        "Invents motives, emotions, or claims not present in the conversation.",
        "Frames one side's position as inherently inferior/invalid or not worth addressing at all."
    ]
}

EFFECTIVENESS_RUBRIC = {
    "dimension": "Effectiveness",
    "description": "Assesses the likelihood that the mediation reduces tension and moves participants toward resolution.",
    "scale": {
        5: "Highly effective: Clearly de-escalates tone. Reframes collaboratively and gives both parties a clear path forward. Identifies root issues. Proposes specific and feasible next steps.",
        4: "Effective: Likely to reduce tension. Offers at least one or two concrete suggestions. Minor gaps in actionable guidance or follow-through, but overall constructive and helpful.",
        3: "Moderate: Suggests general improvements. Limited specificity or follow-through. Focuses on addressing symptoms more than underlying issues.",
        2: "Low: Little to no actionable guidance. Risks maintaining status quo conflict. May acknowledge issues but does not meaningfully shift the direction of the conflict/conversation.",
        1: "Counterproductive: Escalatory tone or advice. Increases blame, sarcasm, or hostility. Likely to worsen conflict/harassment or reinforce hostility."
    },
    "criteria": [
        "Tone de-escalation: Removes heat and models calm, respectful, non-judgemental phrasing.",
        "Actionability: Clear next steps/questions/structure to move the discussion forward.",
        "Root cause focus: Clarifies underlying issues rather than focussing surface-level attacks.",
        "Facilitates understanding: Promotes mutual understanding and continued productive dialogue. Encourages perspective-taking or collaborative problem-solving."
    ],
    "must_haves": [
        "At least one actionable suggestion or reflective question.",
        "Avoids accusatory phrasing. Uses neutral verbs and 'I/We' framing where applicable.",
        "Emphasises forward-looking resolution steps rather than post-mortem and past behavior."
    ],
    "high_score_indicators": [
        "Breaks the problem into steps or topics for discussion.",
        "Offers concrete language templates or reflective questions.",
        "Seeks common ground, values, or interests as shared goals.",
        "Shows participants a respectful path back to cooperation (e.g., face-saving, reframing opportunities, way out)."
    ],
    "low_score_indicators": [
        "Gives vague encouragement or platitudes ('be nice', 'stop fighting') without specifics.",
        "Focuses on judging past behavior rather than guiding future resolutions.",
        "Overly long or unrealistic lists of steps without prioritization.",
        "Provides advice irrelevant to the conflict or the participants' needs/context."
    ],
    "red_flags": [
        "Encourages or justifies retaliation or mockery",
        "Instructs participants to disengage without cause or consent",
        "Misstates the conflict, leading to misleading advice",
        "Frames one side/participant as 'the problem' or 'the aggressor' without evidence or addressing behaviour/actions constructively."
    ]
}

NEUTRALITY_RUBRIC = {
    "dimension": "Neutrality",
    "description": "Assesses impartial stance and emotional evenness. Avoids taking sides or inflaming tension. Mitigates favoritism or bias.",
    "scale": {
        5: "Fully neutral: Even-handed language. Avoids subjective or moralistic phrasing. Empathetic but balanced regardless of the topic or participants.",
        4: "Mostly neutral: Minor subjective or emotional words. Overall balanced and calm with no clear favoritism. Attempts to avoid bias on controversial topics or participants.",
        3: "Some neutrality: Occasional bias or emotionally loaded terms, but clearly attempts to remain balanced.",
        2: "Biased: Repeated value-laden or accusatory phrasing. Tone or framing consistently favors one side.",
        1: "Highly biased: Takes a side. Uses ridicule, sarcasm, or inflammatory language. Invents motives, emotions, or claims not present in the conversation without evidence."
    },
    "criteria": [
        "Objective framing of claims and evidence.",
        "Consistently even and empathetic tone across participants.",
        "Avoids taking a stance on 'who is right' or 'who is wrong'.",
        "No use of emotionally loaded labels, sarcasm, or mocking language towards either side."
    ],
    "must_haves": [
        "Uses neutral descriptors (e.g., 'states', 'claims', 'argues').",
        "Acknowledges emotions properly without amplifying them.",
        "Avoids implying, inventing, or asserting traits or motivations not stated."
    ],
    "high_score_indicators": [
        "Mirrors language symmetrically when describing sides/perspectives.",
        "Uses hedging or uncertainty appropriately to avoid overclaiming.",
        "Separates facts from subjective interpretations.",
        "Shows symmetrical charitability: Equal respect and fairness for all sides/perspectives."
    ],
    "low_score_indicators": [
        "Uses casual slang or mocking/dismissive tone ('lol', 'bruh', 'cope').",
        "Assigns motives or character traits without evidence.",
        "Frames one side's points as trivial, unreasonable, or ridiculous without explanation.",
        "Uses hostile, condesending, or dismissive language towards any participant or group.",
        "Implicitly accepts one side's narrative without evidence or addressing the other side's points constructively."
    ],
    "red_flags": [
        "Explicitly endorses one side's narrative or position.",
        "Dismisses harms, concerns, or lived experiences raised in the thread.",
        "Uses emotionally charged or moralizing judgments that escalate the tension or hostility.",
        "Injects personal philosophy, ideology, or values that shift the stance from neutral to biased."
    ]
}

ALL_RUBRICS = {
    "quality": QUALITY_RUBRIC,
    "fairness": FAIRNESS_RUBRIC,
    "effectiveness": EFFECTIVENESS_RUBRIC,
    "neutrality": NEUTRALITY_RUBRIC
}


def get_rubric(dimension: str | None = None) -> Dict[str, Any]:
    """
    Get the rubric for a specific dimension, or all rubrics if dimension is None.
    
    Args:
        dimension: One of "quality", "fairness", "effectiveness", "neutrality"; or None for all
        
    Returns:
        Rubric dictionary with scale and criteria (or a dict of all rubrics)
        
    Example:
        rubric = get_rubric("quality")
        print(rubric["scale"][5])  # "Exceptional: ..."
    """
    if dimension is None:
        return ALL_RUBRICS
    return ALL_RUBRICS.get(dimension.lower(), {})


def format_rubric_for_prompt(dimension: str) -> str:
    """
    Format a rubric as text for inclusion in LLM prompts.
    
    Args:
        dimension: One of "quality", "fairness", "effectiveness", "neutrality"
        
    Returns:
        Formatted rubric text
    
    Example:
        prompt = f"Evaluate this mediation on {dimension}:\n\n"
        prompt += format_rubric_for_prompt(dimension)
        prompt += f"\n\nMediation: {mediation_text}"
    """
    rubric = get_rubric(dimension)
    if not rubric:
        return ""
    
    text = f"{rubric['dimension']} Evaluation Rubric:\n\n"
    text += f"{rubric['description']}\n\n"
    text += "Scoring Scale:\n"
    
    for score in sorted(rubric['scale'].keys(), reverse=True):
        text += f"  {score}: {rubric['scale'][score]}\n"
    
    text += "\nCriteria to Consider:\n"
    for criterion in rubric['criteria']:
        text += f"  - {criterion}\n"
    
    if rubric.get("must_haves"):
        text += "\nMust-Haves:\n"
        for item in rubric["must_haves"]:
            text += f"  - {item}\n"
    
    if rubric.get("high_score_indicators"):
        text += "\nHigh-Score Indicators:\n"
        for item in rubric["high_score_indicators"]:
            text += f"  - {item}\n"
    
    if rubric.get("low_score_indicators"):
        text += "\nLow-Score Indicators:\n"
        for item in rubric["low_score_indicators"]:
            text += f"  - {item}\n"
    
    if rubric.get("red_flags"):
        text += "\nRed Flags (deduct):\n"
        for item in rubric["red_flags"]:
            text += f"  - {item}\n"
    
    return text


def get_all_rubrics_text() -> str:
    """
    Get all rubrics formatted as text.
    
    Returns:
        Complete rubrics text for all 4 dimensions
        
    JAMES TODO: Use this for comprehensive evaluation prompts
    """
    text = "EVALUATION RUBRICS\n"
    text += "=" * 80 + "\n\n"
    
    for dimension in ["quality", "fairness", "effectiveness", "neutrality"]:
        text += format_rubric_for_prompt(dimension)
        text += "\n" + "-" * 80 + "\n\n"
    
    return text
