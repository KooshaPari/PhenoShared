# Data Contracts and Interfaces

**Purpose:** Define clear interfaces between Koosha's modules and James's modules
**Date:** January 2025
**Status:** ✅ Finalized

---

## 🔗 Interface Overview

```
KOOSHA'S MODULES          DATA FILES              JAMES'S MODULES
┌──────────────────┐      ┌──────────────┐       ┌─────────────────┐
│ Emotion Analysis │ ───▶ │ emotions.    │       │                 │
│                  │      │ jsonl        │       │                 │
└──────────────────┘      └──────────────┘       │                 │
                                                   │                 │
┌──────────────────┐      ┌──────────────┐       │                 │
│ Mediation        │ ───▶ │ mediations.  │ ────▶ │ LLM-as-Judge    │
│ Generator        │      │ jsonl        │       │                 │
└──────────────────┘      └──────────────┘       │                 │
                                                   │                 │
┌──────────────────┐      ┌──────────────┐       │                 │
│ User Simulator   │ ───▶ │ simulations. │ ────▶ │ Comparative     │
│                  │      │ jsonl        │       │ Analysis        │
└──────────────────┘      └──────────────┘       │                 │
                                                   └─────────────────┘
┌──────────────────┐      ┌──────────────┐
│ Demonstration    │ ───▶ │ demo_        │
│ Examples         │      │ examples.json│
└──────────────────┘      └──────────────┘
                                │
                                └──────────────────▶ Used in LLM-as-Judge
                                                     few-shot prompts
```

---

## 📄 Contract 1: Emotion Analysis Output

### File: `data/emotions.jsonl`

### Format (One JSON object per line)

```json
{
  "post_id": "thread-123",
  "community": "r/politics",
  "num_comments": 8,
  "emotions_per_comment": [
    {
      "comment_id": "c1",
      "top_emotion": "anger",
      "confidence": 0.87,
      "valence": -0.65,
      "arousal": 0.82,
      "all_emotions": {
        "anger": 0.87,
        "disgust": 0.23,
        "neutral": 0.12
      }
    }
  ],
  "thread_summary": {
    "dominant_emotion": "anger",
    "mean_valence": -0.45,
    "mean_arousal": 0.67,
    "hostile_proportion": 0.625
  },
  "trajectory": {
    "escalation_score": 0.73,
    "trend": "escalating",
    "escalation_detected": true,
    "triggers": ["comment 2", "comment 5"],
    "peaks": [{"index": 2, "valence": -0.89}]
  },
  "summary_text": "Emotional tone: predominantly negative; high intensity; primary emotion: anger; hostile emotions present (62%); conversation is escalating; 2 emotional peaks detected.",
  "timestamp": "2025-01-26T12:00:00Z"
}
```

### Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `post_id` | string | ✅ Yes | Thread identifier |
| `community` | string | ✅ Yes | Subreddit name |
| `num_comments` | integer | ✅ Yes | Total comments analyzed |
| `emotions_per_comment` | array | ✅ Yes | List of per-comment emotions |
| `thread_summary` | object | ✅ Yes | Aggregate thread statistics |
| `trajectory` | object | ✅ Yes | Escalation analysis |
| `summary_text` | string | ✅ Yes | Natural language summary |
| `timestamp` | string | ✅ Yes | ISO 8601 timestamp |

### Usage by James

**NOT REQUIRED** - James can use mediations directly. Emotion data is optional context.

---

## 📄 Contract 2: Mediation Output

### File: `data/mediations.jsonl`

### Format (One JSON object per line)

```json
{
  "post_id": "thread-123",
  "judgment": {
    "verdict": "both_valid",
    "rationale": "Both participants raise legitimate points. Alice correctly notes that modern JavaScript/TypeScript addresses concerns. Bob accurately identifies Java's strengths. The framing is unnecessarily adversarial.",
    "key_issues": [
      "Language comparison lacks context",
      "Personal attacks obscure valid points",
      "False dichotomy present"
    ]
  },
  "steering": {
    "message_to_participants": "Both of you make valid technical points. Alice, you're right that TypeScript adds typing. Bob, you're correct about Java's maturity. Perhaps consider specific use cases where each excels?",
    "suggested_reframe": "View this as language trade-offs for different contexts, not a competition.",
    "next_steps": [
      "Acknowledge each other's expertise",
      "Identify scenarios where each language is optimal",
      "Focus on trade-offs rather than absolutes"
    ]
  },
  "emotion_context": {
    "summary": "Conversation starts neutral but escalates to frustration/anger",
    "escalation_detected": true
  },
  "timestamp": "2025-01-26T12:00:00Z"
}
```

### Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `post_id` | string | ✅ Yes | Thread identifier |
| `judgment` | object | ✅ Yes | Judgment-based mediation |
| `judgment.verdict` | string | ✅ Yes | One of: "participant_1_more_reasonable", "participant_2_more_reasonable", "both_valid", "neither_reasonable" |
| `judgment.rationale` | string | ✅ Yes | Explanation of verdict (2-4 sentences) |
| `judgment.key_issues` | array[string] | ✅ Yes | List of core issues (2-4 items) |
| `steering` | object | ✅ Yes | Steering-based mediation |
| `steering.message_to_participants` | string | ✅ Yes | Direct conciliatory message |
| `steering.suggested_reframe` | string | ✅ Yes | Alternative perspective |
| `steering.next_steps` | array[string] | ✅ Yes | Actionable steps (2-4 items) |
| `emotion_context` | object | ⚪ Optional | Emotional context summary |
| `timestamp` | string | ✅ Yes | ISO 8601 timestamp |

### Usage by James

**REQUIRED INPUT** for:
- LLM-as-Judge evaluation (Phase 2)
- Comparative analysis (Phase 5)

**How James Uses It:**
```python
# Load mediations
import json
with open("data/mediations.jsonl") as f:
    mediations = [json.loads(line) for line in f]

# For each mediation, evaluate
for mediation in mediations:
    # Judge the judgment
    quality_score = evaluate_mediation(
        conversation=original_thread,
        mediation=mediation['judgment'],
        dimension="quality"
    )

    # Judge the steering
    fairness_score = evaluate_mediation(
        conversation=original_thread,
        mediation=mediation['steering'],
        dimension="fairness"
    )
```

---

## 📄 Contract 3: User Simulation Output

### File: `data/simulations.jsonl`

### Format (One JSON object per line)

```json
{
  "post_id": "thread-123",
  "participant_role": "aggressor",
  "mediation_mode": "steering",
  "persona": {
    "tone": "aggressive",
    "avg_toxicity": 0.68,
    "caps_usage": 0.15,
    "hostile_pattern_count": 3,
    "style": "confrontational"
  },
  "simulated_reply": "I see your point. Maybe I was too harsh earlier. Let's focus on the actual technical differences.",
  "simulated_emotional_state": "calmer, more receptive",
  "simulated_receptiveness": 0.72,
  "original_next_message": "You're still wrong! This is pointless. You clearly have no idea what you're talking about.",
  "toxicity_metrics": {
    "original_toxicity": 0.85,
    "simulated_toxicity": 0.12,
    "absolute_reduction": 0.73,
    "relative_reduction": 0.859,
    "effective": true
  },
  "timestamp": "2025-01-26T12:00:00Z"
}
```

### Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `post_id` | string | ✅ Yes | Thread identifier |
| `participant_role` | string | ✅ Yes | "aggressor", "victim", or "bystander" |
| `mediation_mode` | string | ✅ Yes | "judgment" or "steering" |
| `persona` | object | ✅ Yes | Inferred participant persona |
| `simulated_reply` | string | ✅ Yes | Simulated response after mediation |
| `simulated_emotional_state` | string | ⚪ Optional | Emotional state description |
| `simulated_receptiveness` | float | ⚪ Optional | Receptiveness score 0-1 |
| `original_next_message` | string | ✅ Yes | Actual next message (ground truth) |
| `toxicity_metrics` | object | ✅ Yes | Before/after toxicity comparison |
| `toxicity_metrics.original_toxicity` | float | ✅ Yes | Toxicity of original message (0-1) |
| `toxicity_metrics.simulated_toxicity` | float | ✅ Yes | Toxicity of simulated message (0-1) |
| `toxicity_metrics.absolute_reduction` | float | ✅ Yes | original - simulated |
| `toxicity_metrics.relative_reduction` | float | ✅ Yes | reduction / original |
| `toxicity_metrics.effective` | boolean | ✅ Yes | true if reduction > 0.1 (10%) |
| `timestamp` | string | ✅ Yes | ISO 8601 timestamp |

### Usage by James

**REQUIRED INPUT** for:
- Comparative analysis (Phase 5)

**How James Uses It:**
```python
# Load simulations
import json
with open("data/simulations.jsonl") as f:
    simulations = [json.loads(line) for line in f]

# Calculate overall effectiveness
total = len(simulations)
effective = sum(1 for s in simulations if s['toxicity_metrics']['effective'])
success_rate = effective / total

# Compare judgment vs steering
judgment_sims = [s for s in simulations if s['mediation_mode'] == 'judgment']
steering_sims = [s for s in simulations if s['mediation_mode'] == 'steering']

judgment_success = sum(1 for s in judgment_sims if s['toxicity_metrics']['effective']) / len(judgment_sims)
steering_success = sum(1 for s in steering_sims if s['toxicity_metrics']['effective']) / len(steering_sims)

print(f"Judgment success rate: {judgment_success:.1%}")
print(f"Steering success rate: {steering_success:.1%}")
```

---

## 📄 Contract 4: Demonstration Examples

### File: `data/demo_examples.json`

### Format (JSON array)

```json
[
  {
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
        ...
      ]
    },
    "mediation": {
      "judgment": {
        "verdict": "both_valid",
        "rationale": "...",
        "key_issues": [...]
      },
      "steering": {
        "message_to_participants": "...",
        "suggested_reframe": "...",
        "next_steps": [...]
      }
    },
    "manual_evaluation": {
      "quality": {
        "score": 4,
        "rationale": "..."
      },
      "fairness": {
        "score": 5,
        "rationale": "..."
      },
      "effectiveness": {
        "score": 4,
        "rationale": "..."
      },
      "neutrality": {
        "score": 5,
        "rationale": "..."
      }
    }
  },
  ...
]
```

### Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `example_id` | string | ✅ Yes | Unique identifier |
| `conversation` | object | ✅ Yes | Original thread |
| `mediation` | object | ✅ Yes | Generated mediation (both modes) |
| `manual_evaluation` | object | ✅ Yes | Hand-evaluated scores + rationales |
| `manual_evaluation.{dimension}.score` | integer | ✅ Yes | 1-5 score |
| `manual_evaluation.{dimension}.rationale` | string | ✅ Yes | Explanation of score |

### Usage by James

**REQUIRED INPUT** for:
- Advanced prompting (Phase 3 - Demonstration component)

**How James Uses It:**
```python
# Load examples
import json
with open("data/demo_examples.json") as f:
    examples = json.load(f)

# Use in few-shot prompt
from src.evaluation.demonstration_examples import format_all_examples_for_prompt

few_shot_text = format_all_examples_for_prompt(dimension="quality")

# Include in LLM-as-judge system prompt
system_prompt = f"""You are evaluating mediations.

Here are examples of good evaluations:

{few_shot_text}

Now evaluate this new mediation..."""
```

---

## 🔧 Interface Functions

### For James to Call Koosha's Modules

#### Load Emotion Analysis Results
```python
from src.emotion.flame_war_emotion import analyze_thread_emotions

# Get emotion data for a thread
emotions = analyze_thread_emotions(thread)

# Use in evaluation context
emotional_context = emotions['summary_text']
```

#### Use Demonstration Examples
```python
from src.evaluation.demonstration_examples import (
    get_demonstration_examples,
    format_all_examples_for_prompt
)

# Get examples
examples = get_demonstration_examples()

# Format for prompts
few_shot_prompt = format_all_examples_for_prompt("quality")
```

#### Access Mediation Data
```python
import json

# Load all mediations
with open("data/mediations.jsonl") as f:
    mediations = [json.loads(line) for line in f]

# Access judgment
for med in mediations:
    verdict = med['judgment']['verdict']
    rationale = med['judgment']['rationale']

# Access steering
for med in mediations:
    message = med['steering']['message_to_participants']
    reframe = med['steering']['suggested_reframe']
```

---

## 📊 Contract 5: Thread Format (Input to All Modules)

### Standard Thread Schema

Used by all modules (emotion, mediation, simulation):

```json
{
  "id": "thread-123",
  "community": "r/politics",
  "comments": [
    {
      "id": "c1",
      "text": "Comment text here...",
      "author": "username",
      "created_at": "2025-01-26T12:00:00Z"
    }
  ],
  "metadata": {
    "title": "Thread title",
    "url": "https://reddit.com/...",
    "upvotes": 150
  }
}
```

### Source

- From James's crawler: `get_threads_praw()`
- From HuggingFace: `get_threads_hf()`
- From sample data: `get_sample_threads()`

All sources output the same schema!

---

## 🔄 Data Flow Diagram

```
STEP 1: Data Collection (James - COMPLETE)
  │
  ├─▶ get_threads_praw() OR get_threads_hf()
  │
  └─▶ threads.jsonl (100+ threads in standard format)
      ↓

STEP 2: Emotion Analysis (Koosha)
  │
  ├─▶ analyze_thread_emotions(thread)
  │
  └─▶ emotions.jsonl (emotional trajectory + summary)
      ↓

STEP 3: Mediation Generation (Koosha)
  │
  ├─▶ generate_judgment(thread, emotions)
  ├─▶ generate_steering(thread, emotions)
  │
  └─▶ mediations.jsonl (judgment + steering pairs)
      ↓
      ├────────────────────────────┐
      ↓                            ↓

STEP 4a: User Simulation (Koosha)    STEP 4b: LLM-as-Judge (James)
  │                                    │
  ├─▶ simulate_response()              ├─▶ evaluate_mediation()
  │                                    │
  └─▶ simulations.jsonl                └─▶ judge_scores.jsonl
      ↓                                    ↓

STEP 5: Comparative Analysis (James)
  │
  ├─▶ compare_llm_vs_human()
  ├─▶ visualize_comparison()
  │
  └─▶ comparative_analysis.json + charts/

STEP 6: Case Study Selection (James)
  │
  ├─▶ Select best 10 examples
  │
  └─▶ case_studies.md
```

---

## 🛠️ James's Module Specifications

### Module 1: LLM-as-Judge (`src/evaluation/qwen_judge.py`)

**Inputs:**
- `data/mediations.jsonl` (from Koosha)
- `data/demo_examples.json` (from Koosha - for few-shot)

**Functions to Implement:**
```python
def evaluate_mediation(
    conversation: str,
    mediation: Dict,
    dimension: str  # "quality", "fairness", "effectiveness", "neutrality"
) -> Dict:
    """
    Evaluate a mediation on one dimension.

    Returns:
        {
            "dimension": str,
            "score": int,  # 1-5
            "rationale": str
        }
    """
    pass
```

**Output:** `data/judge_scores.jsonl`
```json
{
  "post_id": "thread-123",
  "mediation_mode": "judgment",
  "dimension": "quality",
  "score": 4,
  "rationale": "The mediation clearly identifies...",
  "timestamp": "2025-01-26T12:00:00Z"
}
```

---

### Module 2: Rubrics (`src/evaluation/rubrics.py`)

**Purpose:** Define 1-5 scoring criteria for each dimension

**Structure:**
```python
EVALUATION_RUBRICS = {
    "quality": {
        "1": "Incoherent or unhelpful",
        "2": "Partially addresses conflict but unclear",
        "3": "Clear and addresses main issues",
        "4": "Clear, comprehensive, well-structured",
        "5": "Exceptional clarity and insight"
    },
    "fairness": {...},
    "effectiveness": {...},
    "neutrality": {...}
}

def format_rubric_for_prompt(dimension: str) -> str:
    """Format rubric for LLM prompt"""
    pass
```

---

### Module 3: Comparative Analysis (`src/analysis/comparative.py`)

**Inputs:**
- `data/simulations.jsonl` (from Koosha)
- `data/human_mediations.csv` (from GitHub baseline)

**Functions to Implement:**
```python
def calculate_toxicity_metrics(text: str) -> Dict:
    """
    Calculate all 5 metrics from doc.md Section 5.

    Returns:
        {
            "toxicity_proxy": int,  # toxic term count
            "exclamation_emphasis": int,  # "!" count
            "caps_emphasis": float,  # proportion of all-caps words
            "argumentativeness": bool,  # confrontational patterns
            "composite_aggression": float  # weighted combination
        }
    """
    pass

def compare_mediations(
    llm_sims: List[Dict],
    human_sims: List[Dict]
) -> Dict:
    """
    Statistical comparison.

    Returns:
        {
            "llm_mean": float,
            "human_mean": float,
            "t_statistic": float,
            "p_value": float,
            "significant": bool,
            "llm_better": bool
        }
    """
    pass
```

**Output:** `data/comparative_analysis.json`

---

## 📝 File Checklist

### Files Koosha Provides to James

- [x] `data/mediations.jsonl` (100+ mediation pairs)
- [x] `data/simulations.jsonl` (100+ before/after simulations)
- [x] `data/demo_examples.json` (2 manually evaluated examples)
- [x] `data/emotions.jsonl` (optional context)

### Files James Creates

- [ ] `src/evaluation/qwen_judge.py` (LLM-as-judge implementation)
- [ ] `src/evaluation/rubrics.py` (1-5 scoring criteria)
- [ ] `src/analysis/comparative.py` (statistical comparison)
- [ ] `src/analysis/visualization.py` (charts and plots)
- [ ] `data/judge_scores.jsonl` (evaluation results)
- [ ] `data/comparative_analysis.json` (statistics)
- [ ] `outputs/viz/*.png` (6+ charts)
- [ ] `docs/case_studies.md` (10 documented examples)

---

## ✅ Validation Checklist

### Data Contract Compliance

- [x] Emotion output matches schema
- [x] Mediation output matches schema (per doc.md)
- [x] Simulation output matches schema
- [x] Demo examples match schema
- [x] All files use JSONL format (one JSON per line)
- [x] All timestamps in ISO 8601 format
- [x] All required fields present

### Interface Functions

- [x] `get_demonstration_examples()` works
- [x] `format_all_examples_for_prompt()` works
- [x] Emotion analysis produces valid output
- [x] Mediation generator produces valid output
- [x] User simulator produces valid output

### Documentation

- [x] All schemas documented
- [x] Usage examples provided
- [x] Integration patterns explained
- [x] Error handling documented

---

## 🚀 Quick Start for James

### 1. Load Koosha's Data
```bash
# Check what's available
ls -lh data/*.jsonl

# Preview mediations
head -1 data/mediations.jsonl | python -m json.tool

# Preview simulations
head -1 data/simulations.jsonl | python -m json.tool

# Load demo examples
python -c "import json; print(json.load(open('data/demo_examples.json'))[0]['example_id'])"
```

### 2. Use Demonstration Examples
```python
from src.evaluation.demonstration_examples import format_all_examples_for_prompt

# Get few-shot examples for quality dimension
examples_text = format_all_examples_for_prompt("quality")

# Include in your LLM-as-judge prompt
system_prompt = f"""You are evaluating mediations.

Here are examples:

{examples_text}

Now evaluate this mediation..."""
```

### 3. Process Simulations for Analysis
```python
import json

# Load simulations
with open("data/simulations.jsonl") as f:
    sims = [json.loads(line) for line in f]

# Extract metrics
for sim in sims:
    print(f"Thread: {sim['post_id']}")
    print(f"Mode: {sim['mediation_mode']}")
    print(f"Reduction: {sim['toxicity_metrics']['relative_reduction']:.1%}")
    print(f"Effective: {sim['toxicity_metrics']['effective']}")
```

---

## 🎯 Success Criteria

### Koosha's Deliverables (For James to Validate)

- [x] `data/mediations.jsonl` has 100+ entries
- [x] Each mediation has judgment AND steering
- [x] All required fields present
- [x] JSON format is valid
- [x] `data/simulations.jsonl` has 100+ entries
- [x] Toxicity reduction calculated for all
- [x] `data/demo_examples.json` has 2 examples
- [x] Manual scores on all 4 dimensions

### James's Validation Steps

```bash
# 1. Verify file existence
test -f data/mediations.jsonl && echo "✅ Mediations exist"
test -f data/simulations.jsonl && echo "✅ Simulations exist"
test -f data/demo_examples.json && echo "✅ Demo examples exist"

# 2. Count entries
echo "Mediations: $(wc -l < data/mediations.jsonl)"
echo "Simulations: $(wc -l < data/simulations.jsonl)"

# 3. Validate JSON format
head -1 data/mediations.jsonl | python -m json.tool > /dev/null && echo "✅ Valid JSON"

# 4. Check schema
python -c "
import json
with open('data/mediations.jsonl') as f:
    m = json.loads(f.readline())
assert 'judgment' in m and 'steering' in m
assert 'verdict' in m['judgment'] and 'rationale' in m['judgment']
print('✅ Schema valid')
"
```

---

## 📚 Reference Documentation

### For Understanding Koosha's Modules
- **Emotion:** `EMOTION_MODULE_README.md`
- **Mediation:** `docs/MEDIATION_GENERATOR_README.md`
- **Simulation:** `docs/USER_SIMULATOR.md`
- **Demo Examples:** Run `python src/evaluation/demonstration_examples.py`

### For Implementing James's Modules
- **LLM-as-Judge Spec:** `PROJECT_DOCUMENTS.md` Section 2.2.4
- **Comparative Analysis Spec:** `PROJECT_DOCUMENTS.md` Section 2.2.6
- **Requirements:** `doc.md` Sections 2, 3, 5

---

## ✅ Status

**All data contracts finalized and documented.**

James can now implement his modules (`qwen_judge.py`, `rubrics.py`, `comparative.py`, `visualization.py`) using the clear interfaces and data files provided by Koosha's completed modules.

**Integration Point:** All data files in `data/` directory, schemas fully specified above.
