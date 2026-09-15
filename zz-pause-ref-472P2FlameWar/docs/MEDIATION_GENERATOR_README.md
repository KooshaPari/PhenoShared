# Mediation Generator Module

**Author:** Koosha
**Module:** `src/mediation/mediation_generator.py`
**Purpose:** Generate judgment and steering mediations for flame war conversations

---

## Overview

This module implements automated mediation generation for online flame wars using Large Language Models. It generates two types of mediations:

1. **Judgment**: Impartial verdict determining which side is more reasonable
2. **Steering**: Conciliatory message to defuse tension and guide dialogue

The module integrates with the emotion analysis system to provide context-aware mediations.

---

## Features

- ✅ **Dual Mediation Modes**: Judgment (verdict) and Steering (guidance)
- ✅ **Emotion Integration**: Optional emotion context from GoEmotions
- ✅ **Batch Processing**: Process multiple threads efficiently
- ✅ **Robust Error Handling**: Graceful fallbacks when LLM fails
- ✅ **LLM Provider Fallback**: Automatic fallback to alternative providers
- ✅ **JSONL I/O**: Save/load mediations in standard format
- ✅ **Production-Ready**: Comprehensive logging and error handling

---

## Installation & Setup

### Prerequisites

```bash
# Install dependencies (if not already installed)
pip install transformers torch pydantic pydantic-settings

# Set up LLM provider credentials
cp config/.env.example config/.env
# Edit config/.env with your API keys
```

### Quick Test

```bash
# Run demo (no API required)
python examples/demo_mediation_simple.py

# Run full test suite (requires API)
PYTHONPATH=. python examples/test_mediation_generator.py
```

---

## Usage

### Basic Usage

```python
from src.mediation.mediation_generator import generate_judgment, generate_steering

# Your thread data
thread = {
    "id": "thread-123",
    "comments": [
        {"id": "c1", "author": "Alice", "text": "Your code is wrong..."},
        {"id": "c2", "author": "Bob", "text": "No, yours is wrong..."}
    ]
}

# Generate mediations
judgment = generate_judgment(thread)
steering = generate_steering(thread)

print(judgment['judgment']['verdict'])
# Output: "neither_reasonable" | "participant_1_more_reasonable" | etc.

print(steering['steering']['message_to_participants'])
# Output: "I understand you both have concerns..."
```

### With Emotion Analysis

```python
from src.mediation.mediation_generator import generate_judgment, generate_steering
from src.emotion.goemotions import GoEmotions

# Analyze emotions first
emotion_analyzer = GoEmotions()
emotions = emotion_analyzer.classify_thread(thread)

# Generate with emotion context
judgment = generate_judgment(thread, emotions)
steering = generate_steering(thread, emotions)

# Emotion context is automatically included in the prompt
```

### Batch Processing

```python
from src.mediation.mediation_generator import batch_generate_mediations

# Load threads
import jsonlines
threads = []
with jsonlines.open('data/emotion_annotated_100.jsonl') as f:
    threads = list(f)

# Process all threads
mediations = batch_generate_mediations(
    threads,
    mode="both",           # "judgment", "steering", or "both"
    include_emotions=True, # Analyze emotions first
    progress_callback=lambda curr, total, id, mode: print(f"{curr}/{total}")
)

print(f"Generated {len(mediations)} mediations")
```

### Save/Load Results

```python
from src.mediation.mediation_generator import (
    save_mediations_jsonl,
    load_mediations_jsonl
)

# Save to JSONL
save_mediations_jsonl(mediations, 'data/mediations.jsonl')

# Load from JSONL
loaded = load_mediations_jsonl('data/mediations.jsonl')
```

---

## Output Format

### Judgment Output

```json
{
  "post_id": "thread-123",
  "mode": "judgment",
  "judgment": {
    "verdict": "neither_reasonable",
    "rationale": "Both participants are engaging in personal attacks...",
    "key_issues": [
      "Personal attacks instead of technical critique",
      "Lack of specific examples",
      "Defensive posturing"
    ]
  },
  "timestamp": "2025-01-26T12:00:00Z",
  "llm_meta": {
    "provider": "groq",
    "model": "llama-3.3-70b-versatile"
  }
}
```

### Steering Output

```json
{
  "post_id": "thread-123",
  "mode": "steering",
  "steering": {
    "message_to_participants": "I understand you both have concerns...",
    "suggested_reframe": "Focus on technical trade-offs rather than personal judgments...",
    "next_steps": [
      "Each person provides one concrete example",
      "Explain technical reasoning",
      "Acknowledge multiple approaches can be valid"
    ]
  },
  "timestamp": "2025-01-26T12:00:00Z",
  "llm_meta": {
    "provider": "groq",
    "model": "llama-3.3-70b-versatile"
  }
}
```

### Combined Format (doc.md specification)

```json
{
  "post_id": "thread-123",
  "judgment": {
    "verdict": "neither_reasonable",
    "rationale": "...",
    "key_issues": ["..."]
  },
  "steering": {
    "message_to_participants": "...",
    "suggested_reframe": "...",
    "next_steps": ["..."]
  }
}
```

Use `combine_mediations(judgment_result, steering_result)` to create this format.

---

## API Reference

### Core Functions

#### `generate_judgment(thread, emotions=None)`

Generate judgment-based mediation.

**Parameters:**
- `thread` (Dict): Thread with 'comments' list
- `emotions` (Dict, optional): Emotion analysis from GoEmotions

**Returns:**
- Dict with judgment, post_id, mode, timestamp

**Example:**
```python
judgment = generate_judgment(thread, emotions)
print(judgment['judgment']['verdict'])
```

---

#### `generate_steering(thread, emotions=None)`

Generate steering-based mediation.

**Parameters:**
- `thread` (Dict): Thread with 'comments' list
- `emotions` (Dict, optional): Emotion analysis from GoEmotions

**Returns:**
- Dict with steering, post_id, mode, timestamp

**Example:**
```python
steering = generate_steering(thread, emotions)
print(steering['steering']['message_to_participants'])
```

---

#### `batch_generate_mediations(threads, mode="both", include_emotions=True, progress_callback=None)`

Generate mediations for multiple threads.

**Parameters:**
- `threads` (List[Dict]): List of thread dictionaries
- `mode` (str): "judgment", "steering", or "both"
- `include_emotions` (bool): Whether to analyze emotions first
- `progress_callback` (callable, optional): Progress tracking function

**Returns:**
- List[Dict]: Mediation results

**Example:**
```python
def progress(curr, total, thread_id, mode):
    print(f"{curr}/{total}: {thread_id} ({mode})")

mediations = batch_generate_mediations(
    threads,
    mode="both",
    progress_callback=progress
)
```

---

### Utility Functions

#### `format_emotion_context(emotions)`

Format emotion data for prompts.

#### `format_thread_for_mediation(thread, emotions=None)`

Format thread into readable conversation.

#### `combine_mediations(judgment_result, steering_result)`

Combine judgment and steering into single output.

#### `save_mediations_jsonl(mediations, output_path)`

Save mediations to JSONL file.

#### `load_mediations_jsonl(input_path)`

Load mediations from JSONL file.

---

## Prompt Design

### Judgment System Prompt

```
You are an impartial mediator analyzing online conflicts.

Your task:
1. Identify the core disagreement between participants
2. Evaluate each participant's arguments objectively
3. Determine which position is more reasonable (if any)
4. Provide a fair verdict with clear rationale
5. List key issues that need resolution

Principles:
- Be objective and fact-based
- Consider logical consistency and evidence
- Recognize when both sides have valid points
- Avoid personal judgments about participants
- Focus on arguments, not character
```

**Temperature:** 0.7
**Max Tokens:** 800

---

### Steering System Prompt

```
You are a conflict mediator for online discussions.

Your task:
1. Acknowledge emotions without taking sides
2. Reframe the conflict constructively
3. Identify potential common ground or compromise
4. Guide participants toward respectful dialogue
5. Suggest concrete next steps for productive conversation

Principles:
- Stay neutral - never favor one side
- Be empathetic but professional
- Focus on shared interests or goals
- De-escalate by redirecting to substance
- Be specific and actionable
```

**Temperature:** 0.8 (more creative)
**Max Tokens:** 800

---

## Integration

### With Emotion Analysis

```python
from src.emotion.goemotions import GoEmotions
from src.mediation.mediation_generator import generate_judgment

# Analyze emotions
emotion_analyzer = GoEmotions()
emotions = emotion_analyzer.classify_thread(thread)

# Generate with context
judgment = generate_judgment(thread, emotions)
```

Emotion context is automatically formatted and included in the prompt:
```
[EMOTION CONTEXT: Thread emotion: valence=-0.45, arousal=0.67 | High-emotion points at comments: [2, 4] | Dominant emotions: anger(3), disgust(2), annoyance(1)]
```

---

### With User Simulator (Module 3)

```python
from src.mediation.mediation_generator import generate_steering
from src.simulation.user_simulator import simulate_response

# Generate mediation
steering = generate_steering(thread)

# Simulate response
simulated = simulate_response(
    thread,
    steering['steering'],
    role="aggressor",
    persona={...}
)

# Calculate effectiveness
reduction = calculate_toxicity_reduction(
    simulated['simulated_reply'],
    simulated['original_next_message']
)
```

---

### With LLM-as-Judge (James's Module)

```python
# Generate mediations
mediations = batch_generate_mediations(threads, mode="both")

# Save for evaluation
save_mediations_jsonl(mediations, 'data/mediations.jsonl')

# James's module evaluates:
# - Quality: Clarity and comprehensiveness
# - Fairness: Impartiality and balance
# - Effectiveness: Likely to de-escalate
# - Neutrality: Avoids taking sides
```

---

## Error Handling

The module handles errors gracefully:

### LLM Failure

If LLM generation fails, returns fallback:

```python
{
    "post_id": "thread-123",
    "judgment": {
        "verdict": "error",
        "rationale": "Generation failed: <error message>",
        "key_issues": []
    },
    "error": "<error message>"
}
```

### Invalid JSON Response

If LLM returns invalid JSON, attempts extraction:
1. Try direct JSON parse
2. Extract from markdown code blocks
3. Find JSON objects in text
4. Return empty dict as last resort

### Provider Fallback

Uses `send_with_fallback()` for automatic provider switching:
- Primary provider fails → try secondary
- Rate limited → cooldown and retry
- All providers fail → return error

---

## Performance

### Speed

- **Single mediation:** ~2-5 seconds (depends on provider)
- **Batch 100 threads:** ~5-10 minutes (with both modes)
- **With emotions:** +~1-2 seconds per thread

### Cost Optimization

- Uses prompt caching in LLM factory
- Batch emotion analysis (efficient)
- Prioritizes free providers (Groq, Cerebras, OpenRouter)

### Concurrency

Currently sequential. For parallel processing:

```python
from concurrent.futures import ThreadPoolExecutor

with ThreadPoolExecutor(max_workers=5) as executor:
    futures = [
        executor.submit(generate_judgment, thread)
        for thread in threads
    ]
    results = [f.result() for f in futures]
```

---

## Testing

### Unit Tests

```bash
# Run test suite
PYTHONPATH=. python examples/test_mediation_generator.py
```

Tests cover:
- Single judgment generation
- Single steering generation
- Emotion integration
- Batch processing
- Combined format
- Save/load operations

### Manual Testing

```bash
# Demo without API
python examples/demo_mediation_simple.py

# Test with sample thread
python -c "
from src.mediation.mediation_generator import generate_judgment
thread = {'id': 't1', 'comments': [{'text': 'test', 'author': 'A'}]}
print(generate_judgment(thread))
"
```

---

## Troubleshooting

### "Settings object has no attribute 'LLM_PROVIDER'"

**Solution:** Settings use lowercase `llm_provider`. Update `config/.env`:
```bash
llm_provider=groq  # or openai, cerebras, etc.
```

### Emotion analysis returns neutral

**Issue:** GoEmotions model not downloaded or GPU not available

**Solution:**
```python
# Check availability
from src.emotion.goemotions import GoEmotions
analyzer = GoEmotions()
print(analyzer.available)  # Should be True

# Force CPU
analyzer = GoEmotions(device="cpu")
```

### JSON parsing fails

**Issue:** LLM returns markdown or extra text

**Solution:** Module handles this automatically via `_extract_json_from_response()`. If issues persist, check LLM provider settings.

---

## File Structure

```
src/mediation/
├── mediation_generator.py      # Main module (511 lines)
├── strategies/
│   └── llm_mediator.py         # Reference implementation
└── context/
    └── participant_analyzer.py  # Participant analysis

examples/
├── demo_mediation_simple.py     # No-API demo
└── test_mediation_generator.py  # Full test suite

data/
├── emotion_annotated_100.jsonl  # Input data
└── mediations.jsonl            # Output data (generated)
```

---

## Code Statistics

- **Total Lines:** 511
- **Code Lines:** 353
- **Functions:** 9 public functions
- **Prompt Templates:** 2 (judgment, steering)
- **Error Handling:** Comprehensive with fallbacks

---

## Contributing

To extend this module:

1. **Add new mediation mode:**
   - Create new system prompt
   - Implement `generate_<mode>()` function
   - Update `batch_generate_mediations()`

2. **Improve prompts:**
   - Edit `JUDGMENT_SYSTEM_PROMPT` or `STEERING_SYSTEM_PROMPT`
   - Test with sample threads
   - Validate output format

3. **Add features:**
   - Multi-language support
   - Custom mediation styles
   - Domain-specific mediations

---

## References

- **Assignment:** `doc.md` Section 1 (Phase 1)
- **Your Tasks:** `YOUR_TASKS_KOOSHA.md` Module 2
- **LLM Factory:** `src/llm/clients/factory.py`
- **Emotion Analysis:** `src/emotion/goemotions.py`
- **Existing Mediator:** `src/mediation/strategies/llm_mediator.py`

---

## License

Part of Flame War Mediation System (CS 472 Project)

---

## Contact

For questions or issues:
- Check `YOUR_TASKS_KOOSHA.md` for task details
- Review `PROJECT_DOCUMENTS.md` Section 2.2.3
- See examples in `examples/` directory

**Module Status:** ✅ Production-Ready
**Lines of Code:** 511
**Test Coverage:** 6 test scenarios
**Documentation:** Complete
