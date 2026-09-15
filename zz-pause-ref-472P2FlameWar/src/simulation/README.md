# Simulation Module

## Overview

The simulation module provides automated user response simulation for evaluating mediation effectiveness. It uses LLMs to generate realistic participant responses based on inferred personas and communication patterns.

## Module Structure

```
src/simulation/
├── __init__.py           # Public API exports
├── user_simulator.py     # Core simulation functionality
└── README.md            # This file
```

## Key Components

### Persona Inference
Analyzes message history to detect:
- Communication tone (aggressive, defensive, neutral, sarcastic)
- Writing patterns (caps usage, exclamations, questions)
- Toxicity levels (average and peak)
- Behavioral patterns (hostile language, personal attacks)

### Response Simulation
Generates realistic responses using:
- Participant persona profile
- Thread conversation context
- Mediation intervention content
- LLM-based text generation

### Toxicity Measurement
Calculates effectiveness via:
- Before/after toxicity comparison
- Absolute reduction (score difference)
- Relative reduction (percentage)
- Effectiveness threshold (>10%)

### Batch Processing
Enables large-scale evaluation:
- Process multiple threads efficiently
- Parallel-friendly design
- Progress tracking
- Error handling and recovery

### Aggregate Analysis
Provides comprehensive statistics:
- Overall effectiveness metrics
- Strategy-level breakdowns
- Role-level analysis
- Best practices identification

## Quick Start

```python
from src.simulation import (
    infer_persona,
    simulate_response,
    calculate_toxicity_reduction,
    batch_simulate_responses,
    evaluate_simulation_effectiveness
)

# Infer participant persona
messages = ["You're wrong!", "This is ridiculous!"]
persona = infer_persona(messages)

# Simulate response to mediation
thread = {"id": "abc", "comments": [...]}
mediation = {"messages": [{"text": "Let's discuss calmly."}]}
result = simulate_response(thread, mediation, "aggressor")

# Calculate effectiveness
metrics = calculate_toxicity_reduction(
    result["simulated_reply"],
    "Original toxic message"
)
print(f"Effective: {metrics['effective']}")
```

## Design Principles

### 1. Realistic Simulation
- Uses participant communication patterns
- Preserves personality traits
- Models emotional responses
- Incorporates context awareness

### 2. Measurable Effectiveness
- Quantifiable metrics (toxicity reduction)
- Clear thresholds (>10% improvement)
- Multiple evaluation dimensions
- Statistical significance testing

### 3. Scalability
- Batch processing support
- Efficient persona caching
- Parallel-friendly architecture
- Resource-aware processing

### 4. Transparency
- Detailed persona profiles
- Simulation metadata
- Receptiveness scoring
- Emotional state tracking

### 5. Flexibility
- Multiple participant roles
- Various mediation strategies
- Configurable thresholds
- Extensible evaluation

## Implementation Details

### Persona Detection Algorithm

1. **Toxicity Analysis**
   - Calculate per-message toxicity scores
   - Compute average and maximum toxicity
   - Identify escalation patterns

2. **Pattern Recognition**
   - Excessive caps (>15% capitalized)
   - High exclamations (>1.5 per message)
   - Hostile language (avg toxicity >0.4)
   - Personal attacks (max toxicity >0.7)

3. **Tone Classification**
   - Aggressive: High toxicity + exclamations
   - Defensive: Medium toxicity + low questions
   - Sarcastic: Questions + medium toxicity
   - Neutral: Low toxicity overall

4. **Style Inference**
   - Explosive: High caps + high exclamations
   - Confrontational: High toxicity
   - Engaged: Many messages + low toxicity
   - Passive: Default fallback

### Simulation Process

1. **Context Building**
   - Extract recent thread messages
   - Identify participant role
   - Retrieve persona profile
   - Format mediation content

2. **Prompt Engineering**
   - System prompt: Simulation instructions
   - User prompt: Context + persona + mediation
   - Temperature: 0.7 (realistic variability)
   - Output: JSON with reply, state, receptiveness

3. **Response Generation**
   - Call LLM via `send_with_fallback`
   - Parse structured JSON output
   - Extract simulated reply and metadata
   - Fallback to rule-based if API fails

4. **Quality Assessment**
   - Validate response coherence
   - Check persona alignment
   - Calculate receptiveness score
   - Track emotional state

### Effectiveness Calculation

```
relative_reduction = (original_toxicity - simulated_toxicity) / original_toxicity
effective = relative_reduction > 0.10
```

Example:
- Original: 0.8 toxicity
- Simulated: 0.3 toxicity
- Reduction: (0.8 - 0.3) / 0.8 = 0.625 = 62.5%
- Effective: True (>10%)

## Configuration

The module uses existing infrastructure:
- LLM client: `src/llm/clients/factory.py`
- Toxicity scoring: `src/detection/heuristics.py`
- Settings: `src/config/settings.py`

No additional configuration required.

## Testing

Run tests:
```bash
pytest tests/simulation/test_user_simulator.py -v
```

Test coverage:
- Persona inference (multiple tones)
- Response simulation (different roles)
- Toxicity calculation (various scenarios)
- Batch processing (multiple threads)
- Effectiveness evaluation (aggregate stats)
- Integration workflows (end-to-end)

## Performance Characteristics

### Latency
- Persona inference: <100ms (local)
- Response simulation: 1-3s (LLM dependent)
- Toxicity calculation: <50ms (local)
- Batch processing: ~2s per thread

### Throughput
- Sequential: ~30 threads/minute
- Parallel: ~100 threads/minute (with proper batching)

### Costs
- ~200-500 tokens per simulation
- $0.001-0.005 per simulation (model dependent)
- Batch of 100: $0.10-0.50

## Limitations

1. **Simulation Fidelity**: LLM responses may not perfectly match real users
2. **Persona Accuracy**: Rule-based inference has inherent limits
3. **Context Constraints**: Limited by LLM token windows
4. **API Dependency**: Requires external LLM service
5. **Cultural Bias**: Toxicity scoring may vary across cultures

## Future Enhancements

1. **Fine-Tuned Models**: Train specialized simulator
2. **Multi-Turn Conversations**: Simulate full interaction chains
3. **Persona Clustering**: Group similar user types
4. **Human Validation**: Correlate with real responses
5. **Advanced Metrics**: Beyond toxicity (empathy, understanding)

## Related Modules

- `src/detection/`: Flame war detection and toxicity scoring
- `src/mediation/`: Mediation strategy generation
- `src/llm/`: LLM client infrastructure
- `src/config/`: Configuration management

## Documentation

- Full docs: `docs/USER_SIMULATOR.md`
- Quick start: `docs/USER_SIMULATOR_QUICK_START.md`
- Examples: `examples/demo_user_simulator.py`
- Tests: `tests/simulation/test_user_simulator.py`

## Contributing

When contributing to this module:
1. Maintain persona detection accuracy
2. Preserve simulation realism
3. Keep API consistent
4. Add tests for new features
5. Update documentation

## License

Same as parent project.

## Authors

- Koosha Pari (@kooshapari) - Initial implementation
