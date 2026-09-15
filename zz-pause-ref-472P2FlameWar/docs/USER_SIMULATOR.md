# User Simulator Module

## Overview

The user simulator module (`src/simulation/user_simulator.py`) provides automated evaluation of mediation effectiveness by simulating how participants respond to interventions. This enables testing without requiring real human subjects.

## Features

- **Persona Inference**: Analyze participant messages to infer communication style, tone, and behavioral patterns
- **Response Simulation**: Generate realistic user responses to mediation using LLMs
- **Toxicity Measurement**: Calculate before/after toxicity to measure mediation effectiveness
- **Batch Processing**: Process multiple threads efficiently for large-scale evaluation
- **Aggregate Analysis**: Generate comprehensive statistics across simulations

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    User Simulator Workflow                   │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
          ┌──────────────────────────────────┐
          │   1. Infer Persona               │
          │   - Analyze message history      │
          │   - Detect tone & patterns       │
          │   - Calculate toxicity stats     │
          └──────────────────────────────────┘
                            │
                            ▼
          ┌──────────────────────────────────┐
          │   2. Simulate Response           │
          │   - Build context with persona   │
          │   - Generate LLM response        │
          │   - Assess receptiveness         │
          └──────────────────────────────────┘
                            │
                            ▼
          ┌──────────────────────────────────┐
          │   3. Calculate Metrics           │
          │   - Measure toxicity reduction   │
          │   - Determine effectiveness      │
          │   - Track emotional state        │
          └──────────────────────────────────┘
                            │
                            ▼
          ┌──────────────────────────────────┐
          │   4. Aggregate Results           │
          │   - By strategy                  │
          │   - By role                      │
          │   - Overall statistics           │
          └──────────────────────────────────┘
```

## API Reference

### `infer_persona(messages: List[str]) -> Dict[str, Any]`

Infer participant persona from their message history.

**Parameters:**
- `messages`: List of messages from a single participant

**Returns:**
```python
{
    "tone": str,  # aggressive, defensive, sarcastic, neutral
    "caps_usage": float,  # 0-1, percentage of caps
    "exclamation_frequency": float,  # exclamations per message
    "avg_toxicity": float,  # 0-1, mean toxicity score
    "max_toxicity": float,  # 0-1, peak toxicity
    "patterns": List[str],  # detected patterns
    "communication_style": str,  # explosive, confrontational, engaged, passive
    "message_count": int
}
```

**Example:**
```python
from src.simulation.user_simulator import infer_persona

messages = [
    "YOU ARE COMPLETELY WRONG!!!",
    "This is RIDICULOUS!!",
    "You have NO IDEA what you're talking about!"
]

persona = infer_persona(messages)
print(persona["tone"])  # "aggressive"
print(persona["avg_toxicity"])  # 0.65
```

### `simulate_response(thread, mediation, participant_role, persona=None) -> Dict[str, Any]`

Simulate how a participant responds to mediation.

**Parameters:**
- `thread`: Thread context dictionary
- `mediation`: Mediation intervention dictionary
- `participant_role`: "aggressor", "victim", or "bystander"
- `persona`: Optional pre-computed persona (will infer if None)

**Returns:**
```python
{
    "simulated_reply": str,  # generated response text
    "persona": Dict,  # persona used for simulation
    "emotional_state": str,  # calm, frustrated, angry, defensive
    "receptiveness": float,  # 0-1, openness to mediation
    "metadata": Dict  # provider, model info
}
```

**Example:**
```python
thread = {
    "id": "abc123",
    "comments": [
        {"text": "This is terrible.", "author": "user1"},
        {"text": "You're wrong.", "author": "user2"}
    ]
}

mediation = {
    "messages": [{"text": "Let's discuss this calmly."}],
    "metadata": {"primary_strategy": "steering"}
}

result = simulate_response(thread, mediation, "aggressor")
print(result["simulated_reply"])
print(f"Receptiveness: {result['receptiveness']:.2f}")
```

### `calculate_toxicity_reduction(simulated_reply, original_reply) -> Dict[str, Any]`

Calculate toxicity metrics before/after mediation.

**Parameters:**
- `simulated_reply`: Reply after mediation intervention
- `original_reply`: Original reply that would have been posted

**Returns:**
```python
{
    "original_toxicity": float,  # 0-1
    "simulated_toxicity": float,  # 0-1
    "absolute_reduction": float,  # difference
    "relative_reduction": float,  # percentage
    "effective": bool  # True if >10% reduction
}
```

**Example:**
```python
original = "You're an idiot and your code is garbage."
simulated = "I disagree with this approach. Can we discuss?"

metrics = calculate_toxicity_reduction(simulated, original)
print(f"Reduction: {metrics['relative_reduction']:.1%}")
print(f"Effective: {metrics['effective']}")
```

### `batch_simulate_responses(threads, mediations) -> List[Dict]`

Process multiple threads in batch.

**Parameters:**
- `threads`: List of thread dictionaries
- `mediations`: List of mediation dictionaries (must match threads)

**Returns:**
List of simulation results with complete metrics.

**Example:**
```python
threads = [thread1, thread2, thread3]
mediations = [med1, med2, med3]

results = batch_simulate_responses(threads, mediations)

for result in results:
    print(f"Thread {result['post_id']}: {result['toxicity_reduction']:.1%}")
```

### `evaluate_simulation_effectiveness(simulations) -> Dict[str, Any]`

Generate aggregate statistics across simulations.

**Parameters:**
- `simulations`: List of simulation results from batch_simulate_responses

**Returns:**
```python
{
    "total_simulations": int,
    "effective_count": int,
    "effectiveness_rate": float,  # 0-1
    "avg_toxicity_reduction": float,
    "avg_receptiveness": float,
    "by_strategy": Dict[str, Dict],  # breakdown by mediation strategy
    "by_role": Dict[str, Dict],  # breakdown by participant role
    "summary": {
        "overall_success": bool,
        "best_strategy": str,
        "most_receptive_role": str
    }
}
```

**Example:**
```python
evaluation = evaluate_simulation_effectiveness(results)

print(f"Effectiveness Rate: {evaluation['effectiveness_rate']:.1%}")
print(f"Best Strategy: {evaluation['summary']['best_strategy']}")

for strategy, stats in evaluation['by_strategy'].items():
    print(f"{strategy}: {stats['effectiveness_rate']:.1%}")
```

## Usage Patterns

### Pattern 1: Single Thread Evaluation

```python
from src.simulation.user_simulator import (
    infer_persona,
    simulate_response,
    calculate_toxicity_reduction
)

# Step 1: Get thread and mediation
thread = get_thread("thread_123")
mediation = mediate_thread(thread)

# Step 2: Infer persona from participant's messages
participant_messages = [c["text"] for c in thread["comments"][-3:]]
persona = infer_persona(participant_messages)

# Step 3: Simulate response
simulation = simulate_response(thread, mediation, "aggressor", persona)

# Step 4: Calculate effectiveness
original = thread["comments"][-1]["text"]
metrics = calculate_toxicity_reduction(
    simulation["simulated_reply"],
    original
)

print(f"Effective: {metrics['effective']}")
print(f"Reduction: {metrics['relative_reduction']:.1%}")
```

### Pattern 2: Batch Evaluation

```python
from src.simulation.user_simulator import (
    batch_simulate_responses,
    evaluate_simulation_effectiveness
)

# Step 1: Load threads and mediations
threads = load_flame_war_threads(limit=100)
mediations = [mediate_thread(t) for t in threads]

# Step 2: Batch simulate
results = batch_simulate_responses(threads, mediations)

# Step 3: Evaluate effectiveness
evaluation = evaluate_simulation_effectiveness(results)

# Step 4: Report results
print(f"Total: {evaluation['total_simulations']}")
print(f"Effective: {evaluation['effective_count']}")
print(f"Rate: {evaluation['effectiveness_rate']:.1%}")
```

### Pattern 3: Strategy Comparison

```python
from src.simulation.user_simulator import batch_simulate_responses

# Test multiple strategies on same threads
threads = load_threads(50)

judgment_mediations = [mediate(t, strategy="judgment") for t in threads]
steering_mediations = [mediate(t, strategy="steering") for t in threads]
combined_mediations = [mediate(t, strategy="combined") for t in threads]

# Simulate all strategies
judgment_results = batch_simulate_responses(threads, judgment_mediations)
steering_results = batch_simulate_responses(threads, steering_mediations)
combined_results = batch_simulate_responses(threads, combined_mediations)

# Compare effectiveness
for name, results in [("Judgment", judgment_results),
                       ("Steering", steering_results),
                       ("Combined", combined_results)]:
    eval = evaluate_simulation_effectiveness(results)
    print(f"{name}: {eval['effectiveness_rate']:.1%}")
```

## Persona Detection Logic

The module uses rule-based heuristics combined with toxicity scoring:

### Tone Detection
- **Aggressive**: High toxicity (>0.5) + high exclamations (>1.0)
- **Defensive**: Medium toxicity (>0.3) + low questions (<1)
- **Sarcastic**: Questions present + medium toxicity (>0.2)
- **Neutral**: Low toxicity (<0.3)

### Pattern Detection
- **excessive_caps**: >15% capitalized characters
- **high_exclamation**: >1.5 exclamations per message
- **hostile_language**: Average toxicity >0.4
- **personal_attacks**: Max toxicity >0.7

### Communication Style
- **Explosive**: High caps (>20%) + high exclamations (>2.0)
- **Confrontational**: High toxicity (>0.4)
- **Engaged**: Many messages (>5) + low toxicity (<0.2)
- **Passive**: Default for other cases

## Effectiveness Threshold

A mediation is considered **effective** if:
- Toxicity reduction >10% (relative)
- `relative_reduction = (original - simulated) / original`
- Example: 0.6 → 0.3 = 50% reduction (effective)

## LLM Integration

The simulator uses the existing LLM infrastructure:
- **Provider**: Uses `send_with_fallback` for automatic fallback
- **Temperature**: 0.7 for realistic variability
- **Prompt Structure**: System prompt + context + user persona
- **Output Format**: Structured JSON with reply, emotional state, receptiveness

## Testing

Run tests with:
```bash
pytest tests/simulation/test_user_simulator.py -v
```

Test coverage includes:
- Persona inference (aggressive, neutral, defensive)
- Response simulation (different roles)
- Toxicity reduction calculation
- Batch processing
- Effectiveness evaluation
- Integration workflows

## Performance

### Latency
- Persona inference: <100ms (local computation)
- Response simulation: 1-3s (depends on LLM API)
- Toxicity calculation: <50ms (local heuristics)
- Batch processing: ~2s per thread (parallelizable)

### Costs
- Uses existing LLM infrastructure (OpenRouter)
- ~200-500 tokens per simulation
- Estimated: $0.001-0.005 per simulation (model dependent)
- Batch of 100: $0.10-0.50

## Limitations

1. **Simulation Realism**: LLM simulations may not perfectly match real user behavior
2. **Persona Accuracy**: Rule-based inference has limits; complex personalities may be oversimplified
3. **API Dependency**: Requires LLM API access; fallback to simple rules if unavailable
4. **Context Window**: Limited to recent messages due to token constraints
5. **Cultural Sensitivity**: Toxicity scoring may vary across languages/cultures

## Future Enhancements

1. **Fine-Tuned Simulator**: Train model specifically for user simulation
2. **Persona Clustering**: Group similar personas for better predictions
3. **Multi-Turn Simulation**: Simulate full conversation progressions
4. **Human Validation**: Correlate simulations with real user responses
5. **Cross-Platform**: Extend beyond Reddit to other platforms

## Related Documentation

- [Detection Module](./DETECTION.md) - Flame war detection
- [Mediation Module](./MEDIATION.md) - Mediation strategies
- [Evaluation Framework](./EVALUATION.md) - Overall evaluation approach
- [API Documentation](./API.md) - REST API endpoints

## Support

For issues or questions:
1. Check test files for usage examples
2. Run demo script: `python examples/demo_user_simulator.py`
3. Review inline code documentation
4. Contact: Koosha (@kooshapari)
